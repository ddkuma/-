<?php
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Access-Control-Allow-Headers, Authorization, X-Requested-With");

include_once '../config/database.php';

if ($_SERVER['REQUEST_METHOD'] == 'OPTIONS') {
    exit(0);
}

$database = new Database();
$db = $database->getConnection();

$competitor_id = $_GET['competitor_id'] ?? null;
$completed = $_GET['completed'] ?? null;
$statistics = $_GET['statistics'] ?? null;

// 检查是否为获取评分统计信息的请求
if ($statistics === '1') {
    try {
        // 获取评委统计信息
        $judge_stats_query = "SELECT 
                                j.judge_name,
                                COUNT(s.id) as score_count,
                                AVG(s.score) as avg_score,
                                MIN(s.score) as min_score,
                                MAX(s.score) as max_score
                              FROM judges j 
                              LEFT JOIN scores s ON j.id = s.judge_id 
                              GROUP BY j.id, j.judge_name 
                              ORDER BY j.judge_name";
        $judge_stats_stmt = $db->prepare($judge_stats_query);
        $judge_stats_stmt->execute();
        $judge_stats = $judge_stats_stmt->fetchAll(PDO::FETCH_ASSOC);
        
        // 获取全局统计信息
        $total_query = "SELECT 
                          COUNT(DISTINCT c.id) as total_competitors,
                          COUNT(DISTINCT j.id) as total_judges,
                          COUNT(s.id) as total_scores,
                          AVG(s.score) as overall_avg_score,
                          MIN(s.score) as lowest_score,
                          MAX(s.score) as highest_score
                        FROM competitors c
                        CROSS JOIN judges j
                        LEFT JOIN scores s ON c.id = s.competitor_id AND j.id = s.judge_id";
        $total_stmt = $db->prepare($total_query);
        $total_stmt->execute();
        $total_stats = $total_stmt->fetch(PDO::FETCH_ASSOC);
        
        // 获取评分分布统计
        $distribution_query = "SELECT 
                                 CASE 
                                   WHEN score >= 90 THEN '90-100分'
                                   WHEN score >= 80 THEN '80-89分'
                                   WHEN score >= 70 THEN '70-79分'
                                   WHEN score >= 60 THEN '60-69分'
                                   WHEN score >= 50 THEN '50-59分'
                                   WHEN score >= 40 THEN '40-49分'
                                   WHEN score >= 30 THEN '30-39分'
                                   WHEN score >= 20 THEN '20-29分'
                                   WHEN score >= 10 THEN '10-19分'
                                   ELSE '0-9分'
                                 END as score_range,
                                 COUNT(*) as count
                               FROM scores 
                               GROUP BY score_range
                               ORDER BY MIN(score) DESC";
        $distribution_stmt = $db->prepare($distribution_query);
        $distribution_stmt->execute();
        $score_distribution = $distribution_stmt->fetchAll(PDO::FETCH_ASSOC);
        
        echo json_encode(array(
            "success" => true,
            "judge_stats" => $judge_stats,
            "total_stats" => $total_stats,
            "score_distribution" => $score_distribution
        ));
        
    } catch (Exception $e) {
        echo json_encode(array(
            "success" => false,
            "message" => "获取统计信息失败: " . $e->getMessage()
        ));
    }
    exit;
}

// 检查是否为获取已完成评分选手列表的请求
if ($completed === '1') {
    try {
        // 获取所有有评分数据的选手及其评分统计
        $query = "SELECT 
                    c.id,
                    c.competitor_number,
                    c.status,
                    COUNT(s.id) as score_count,
                    AVG(s.score) as average_score,
                    MIN(s.score) as min_score,
                    MAX(s.score) as max_score
                  FROM competitors c 
                  JOIN scores s ON c.id = s.competitor_id 
                  GROUP BY c.id, c.competitor_number, c.status
                  ORDER BY c.id DESC";
        $stmt = $db->prepare($query);
        $stmt->execute();
        
        $completed_competitors = $stmt->fetchAll(PDO::FETCH_ASSOC);
        
        // 为每个已完成选手计算去除最高分和最低分后的平均分
        foreach ($completed_competitors as &$competitor) {
            if ($competitor['score_count'] >= 3) {
                // 获取该选手的所有评分
                $scores_query = "SELECT score FROM scores WHERE competitor_id = :competitor_id";
                $scores_stmt = $db->prepare($scores_query);
                $scores_stmt->bindParam(':competitor_id', $competitor['id']);
                $scores_stmt->execute();
                $scores = $scores_stmt->fetchAll(PDO::FETCH_COLUMN);
                
                if (count($scores) >= 3) {
                    sort($scores);
                    $middle_scores = array_slice($scores, 1, -1); // 去除最高分和最低分
                    $competitor['average_score'] = round(array_sum($middle_scores) / count($middle_scores), 2);
                }
            } else {
                $competitor['average_score'] = null;
            }
        }
        
        echo json_encode(array(
            "success" => true,
            "completed_competitors" => $completed_competitors
        ));
        
    } catch (Exception $e) {
        echo json_encode(array(
            "success" => false,
            "message" => "获取已完成评分选手失败: " . $e->getMessage()
        ));
    }
    exit;
}

if (!$competitor_id) {
    echo json_encode(array(
        "success" => false,
        "message" => "缺少选手ID"
    ));
    exit;
}

try {
    // 获取指定选手的所有评分
    $query = "SELECT s.score, j.judge_name 
              FROM scores s 
              JOIN judges j ON s.judge_id = j.id 
              WHERE s.competitor_id = :competitor_id 
              ORDER BY j.id";
    $stmt = $db->prepare($query);
    $stmt->bindParam(':competitor_id', $competitor_id);
    $stmt->execute();
    
    $scores = $stmt->fetchAll(PDO::FETCH_ASSOC);
    
    // 获取选手信息
    $competitor_query = "SELECT competitor_number FROM competitors WHERE id = :competitor_id";
    $competitor_stmt = $db->prepare($competitor_query);
    $competitor_stmt->bindParam(':competitor_id', $competitor_id);
    $competitor_stmt->execute();
    $competitor = $competitor_stmt->fetch(PDO::FETCH_ASSOC);
    
    if (count($scores) > 0) {
        // 提取分数并排序
        $score_values = array_column($scores, 'score');
        sort($score_values);
        
        // 去除最高分和最低分，计算剩余分数的平均值
        if (count($score_values) >= 3) {
            $middle_scores = array_slice($score_values, 1, -1); // 去除最高分和最低分
            $average_score = array_sum($middle_scores) / count($middle_scores);
        } else {
            $average_score = null;
        }
        
        echo json_encode(array(
            "success" => true,
            "competitor_number" => $competitor['competitor_number'] ?? '未知',
            "scores" => $scores,
            "all_scores" => $score_values,
            "average_score" => round($average_score, 2)
        ));
    } else {
        echo json_encode(array(
            "success" => false,
            "message" => "该选手暂无评分数据"
        ));
    }
} catch (Exception $e) {
    echo json_encode(array(
        "success" => false,
        "message" => "服务器错误: " . $e->getMessage()
    ));
}
?>